import mongoose from 'mongoose';
import InventoryRecord from '../models/InventoryRecord.js';
import InventoryProduct from '../models/InventoryProduct.js';
import Employee from '../models/Employee.js';
import { DEPARTMENT_VALUES } from '../constants/departments.js';

export async function listBorrowerOptions(req, res) {
  try {
    const list = await Employee.find().select('name email').sort({ name: 1 }).lean();
    res.json(
      list.map((e) => ({
        _id: e._id,
        name: e.name,
        email: e.email,
      }))
    );
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function listProducts(req, res) {
  try {
    const rows = await InventoryProduct.find().sort({ name: 1 }).lean();
    res.json(rows);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function createProduct(req, res) {
  try {
    const { name, category, stockQuantity, unitPrice, supplier, dateAdded } = req.body;
    const n = name != null ? String(name).trim() : '';
    if (!n) return res.status(400).json({ message: 'Product name is required' });
    const cat = category != null ? String(category).trim() : '';
    if (!DEPARTMENT_VALUES.includes(cat)) {
      return res.status(400).json({ message: 'Invalid category' });
    }
    const stock = Number(stockQuantity);
    if (!Number.isFinite(stock) || stock < 0) {
      return res.status(400).json({ message: 'Initial quantity must be zero or a positive number' });
    }
    const price = unitPrice != null ? Number(unitPrice) : 0;
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ message: 'Unit price must be zero or a positive number' });
    }
    const sup = supplier != null ? String(supplier).trim() : '';
    const d = dateAdded ? new Date(dateAdded) : new Date();
    if (Number.isNaN(d.getTime())) {
      return res.status(400).json({ message: 'Invalid date' });
    }

    const row = await InventoryProduct.create({
      name: n,
      category: cat,
      stockQuantity: Math.floor(stock),
      unitPrice: price,
      supplier: sup,
      dateAdded: d,
    });
    res.status(201).json(row);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function listInventory(req, res) {
  try {
    const rows = await InventoryRecord.find()
      .populate('takenBy', 'name email')
      .populate('productId', 'name category stockQuantity')
      .sort({ date: -1, createdAt: -1 });
    res.json(rows);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function createInventory(req, res) {
  try {
    const { componentName, quantity, takenBy, date, productId } = req.body;
    const q = Number(quantity);
    if (!Number.isFinite(q) || q <= 0) {
      return res.status(400).json({ message: 'Quantity must be a positive number' });
    }
    const qi = Math.floor(q);
    if (!mongoose.Types.ObjectId.isValid(takenBy)) {
      return res.status(400).json({ message: 'Invalid employee for taken by' });
    }
    const emp = await Employee.findById(takenBy);
    if (!emp) return res.status(404).json({ message: 'Employee not found' });

    const d = date ? new Date(date) : new Date();
    if (Number.isNaN(d.getTime())) {
      return res.status(400).json({ message: 'Invalid date' });
    }

    let nameForRecord = '';
    let pid = null;

    if (productId != null && String(productId).trim() !== '') {
      if (!mongoose.Types.ObjectId.isValid(productId)) {
        return res.status(400).json({ message: 'Invalid product' });
      }
      const updated = await InventoryProduct.findOneAndUpdate(
        { _id: productId, stockQuantity: { $gte: qi } },
        { $inc: { stockQuantity: -qi } },
        { new: true }
      );
      if (!updated) {
        return res.status(400).json({
          message: 'Product not found or insufficient stock for this quantity',
        });
      }
      nameForRecord = updated.name;
      pid = updated._id;
    } else {
      if (!componentName || !String(componentName).trim()) {
        return res.status(400).json({ message: 'Component name is required' });
      }
      nameForRecord = String(componentName).trim();
    }

    const row = await InventoryRecord.create({
      componentName: nameForRecord,
      productId: pid,
      quantity: qi,
      takenBy,
      quantityReturned: 0,
      date: d,
      returnDate: null,
    });
    const populated = await InventoryRecord.findById(row._id)
      .populate('takenBy', 'name email')
      .populate('productId', 'name category stockQuantity');
    res.status(201).json(populated);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function updateInventoryReturns(req, res) {
  try {
    const { quantityReturned, returnDate } = req.body;
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }
    const row = await InventoryRecord.findById(req.params.id);
    if (!row) return res.status(404).json({ message: 'Not found' });

    const oldQr = row.quantityReturned ?? 0;
    const qr = quantityReturned != null ? Number(quantityReturned) : oldQr;
    if (!Number.isFinite(qr) || qr < 0 || qr > row.quantity) {
      return res.status(400).json({
        message: `Returned quantity must be between 0 and ${row.quantity}`,
      });
    }
    const delta = qr - oldQr;

    if (row.productId && delta !== 0) {
      await InventoryProduct.findByIdAndUpdate(row.productId, { $inc: { stockQuantity: delta } });
    }

    row.quantityReturned = qr;
    if (returnDate != null && String(returnDate).trim() !== '') {
      const rd = new Date(returnDate);
      if (Number.isNaN(rd.getTime())) {
        return res.status(400).json({ message: 'Invalid return date' });
      }
      row.returnDate = rd;
    } else if (qr > 0) {
      if (!row.returnDate) row.returnDate = new Date();
    } else {
      row.returnDate = null;
    }

    await row.save();
    const populated = await InventoryRecord.findById(row._id)
      .populate('takenBy', 'name email')
      .populate('productId', 'name category stockQuantity');
    res.json(populated);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}
