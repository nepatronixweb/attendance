import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { DEPARTMENT_OPTIONS } from '../departments.js';
import PageLayout from '../components/PageLayout.jsx';

function isoDateInput(d) {
  if (!d) return '';
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return '';
  return x.toISOString().slice(0, 10);
}

function fmtDisplayDate(d) {
  if (!d) return '—';
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return '—';
  return x.toLocaleDateString();
}

function fmtMoney(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return '—';
  return x.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function returnStatus(row) {
  const returned = Number(row.quantityReturned) || 0;
  const total = Number(row.quantity) || 0;
  if (returned <= 0) return { label: 'Out', className: 'ongoing' };
  if (returned >= total) return { label: 'Returned', className: 'completed' };
  return { label: 'Partial', className: 'half' };
}

export default function InventoryPage({ onBack }) {
  const [inventoryMode, setInventoryMode] = useState('issue');

  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [borrowers, setBorrowers] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const [componentName, setComponentName] = useState('');
  const [issueProductId, setIssueProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [takenBy, setTakenBy] = useState('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [addBusy, setAddBusy] = useState(false);

  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState(DEPARTMENT_OPTIONS[0]?.value || '');
  const [prodStock, setProdStock] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodSupplier, setProdSupplier] = useState('');
  const [prodDateAdded, setProdDateAdded] = useState(() => new Date().toISOString().slice(0, 10));
  const [productAddBusy, setProductAddBusy] = useState(false);

  const selectedCatalogProduct =
    products.find((p) => String(p._id) === issueProductId) || null;

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const [list, people, plist] = await Promise.all([
        api('/hr/inventory'),
        api('/hr/inventory/borrower-options'),
        api('/hr/inventory/products'),
      ]);
      setRows(list);
      setBorrowers(people);
      setProducts(plist);
    } catch (e) {
      setRows([]);
      setBorrowers([]);
      setProducts([]);
      setError(e.message || 'Could not load inventory');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (borrowers.length > 0 && !takenBy) {
      setTakenBy(borrowers[0]._id);
    }
  }, [borrowers, takenBy]);

  const stats = useMemo(() => {
    const totalStock = products.reduce((sum, p) => sum + (Number(p.stockQuantity) || 0), 0);
    const openIssues = rows.filter((r) => (Number(r.quantityReturned) || 0) < (Number(r.quantity) || 0)).length;
    return {
      products: products.length,
      totalStock,
      issues: rows.length,
      openIssues,
    };
  }, [products, rows]);

  async function handleAddProduct(e) {
    e.preventDefault();
    setError('');
    const stock = Number(prodStock);
    const price = Number(prodPrice);
    if (!prodName.trim()) {
      setError('Enter a product name.');
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      setError('Initial quantity must be zero or a positive number.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setError('Unit price must be zero or a positive number.');
      return;
    }
    setProductAddBusy(true);
    try {
      await api('/hr/inventory/products', {
        method: 'POST',
        body: JSON.stringify({
          name: prodName.trim(),
          category: prodCategory,
          stockQuantity: Math.floor(stock),
          unitPrice: price,
          supplier: prodSupplier.trim(),
          dateAdded: prodDateAdded,
        }),
      });
      setProdName('');
      setProdStock('');
      setProdPrice('');
      setProdSupplier('');
      setProdDateAdded(new Date().toISOString().slice(0, 10));
      await load();
    } catch (err) {
      setError(err.message || 'Could not add product');
    } finally {
      setProductAddBusy(false);
    }
  }

  async function handleIssue(e) {
    e.preventDefault();
    setError('');
    const q = Number(quantity);
    if (!Number.isFinite(q) || q <= 0) {
      setError('Quantity must be a positive number.');
      return;
    }
    if (!takenBy) {
      setError('Choose who took the components.');
      return;
    }
    if (!issueProductId && !componentName.trim()) {
      setError('Enter a component name or pick a product from the catalog.');
      return;
    }
    if (issueProductId && selectedCatalogProduct && q > selectedCatalogProduct.stockQuantity) {
      setError(`Only ${selectedCatalogProduct.stockQuantity} in stock for this product.`);
      return;
    }
    setAddBusy(true);
    try {
      await api('/hr/inventory', {
        method: 'POST',
        body: JSON.stringify({
          componentName: issueProductId ? undefined : componentName.trim(),
          productId: issueProductId || undefined,
          quantity: Math.floor(q),
          takenBy,
          date: issueDate,
        }),
      });
      if (!issueProductId) setComponentName('');
      setQuantity('');
      setIssueDate(new Date().toISOString().slice(0, 10));
      await load();
    } catch (err) {
      setError(err.message || 'Could not add record');
    } finally {
      setAddBusy(false);
    }
  }

  async function saveReturns(row, quantityReturned, returnDateStr) {
    setBusyId(row._id);
    setError('');
    try {
      const qr = Math.min(row.quantity, Math.max(0, Math.floor(Number(quantityReturned)) || 0));
      await api(`/hr/inventory/${row._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          quantityReturned: qr,
          returnDate: returnDateStr && String(returnDateStr).trim() ? returnDateStr : null,
        }),
      });
      await load();
    } catch (err) {
      setError(err.message || 'Could not update returns');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <PageLayout
      className="inventory-page"
      kicker="Admin"
      title="Inventory"
      description="Manage your product catalog, issue items to team members, and track returns."
      footer={
        <button type="button" className="btn btn-outline" onClick={onBack}>
          Back to dashboard
        </button>
      }
    >
      <section className="inventory-kpi-strip" aria-label="Inventory summary">
        <article className="inventory-kpi">
          <span className="inventory-kpi__label">Catalog products</span>
          <strong className="inventory-kpi__value">{loading ? '—' : stats.products}</strong>
        </article>
        <article className="inventory-kpi inventory-kpi--accent">
          <span className="inventory-kpi__label">Units in stock</span>
          <strong className="inventory-kpi__value">{loading ? '—' : stats.totalStock.toLocaleString()}</strong>
        </article>
        <article className="inventory-kpi">
          <span className="inventory-kpi__label">Issue records</span>
          <strong className="inventory-kpi__value">{loading ? '—' : stats.issues}</strong>
        </article>
        <article className="inventory-kpi inventory-kpi--warning">
          <span className="inventory-kpi__label">Outstanding</span>
          <strong className="inventory-kpi__value">{loading ? '—' : stats.openIssues}</strong>
          <span className="inventory-kpi__hint">Not fully returned</span>
        </article>
      </section>

      <div className="card inventory-tabs-card">
        <div className="inventory-tabs" role="tablist" aria-label="Inventory section">
          <button
            type="button"
            role="tab"
            aria-selected={inventoryMode === 'issue'}
            className={`inventory-tab ${inventoryMode === 'issue' ? 'inventory-tab--active' : ''}`}
            onClick={() => setInventoryMode('issue')}
          >
            Issue product
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inventoryMode === 'add-product'}
            className={`inventory-tab ${inventoryMode === 'add-product' ? 'inventory-tab--active' : ''}`}
            onClick={() => setInventoryMode('add-product')}
          >
            Add product
          </button>
        </div>
      </div>

      {error ? <div className="alert error">{error}</div> : null}

      {inventoryMode === 'add-product' ? (
        <>
          <div className="card card--admin">
            <div className="admin-section__head">
              <div className="admin-section__titles">
                <h2 className="admin-section__title">Add product</h2>
                <p className="admin-section__subtitle">
                  Register items with department, stock level, and unit price. Issue them later from the Issue tab.
                </p>
              </div>
            </div>
            <div className="admin-section__body">
              <form onSubmit={handleAddProduct} className="inventory-form">
                <div className="inventory-form__grid">
                  <div className="field-group inventory-form__full">
                    <label className="field" htmlFor="inv-prod-name">
                      Product name
                    </label>
                    <input
                      id="inv-prod-name"
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      autoComplete="off"
                      placeholder="e.g. USB-C hub"
                      required
                    />
                  </div>
                  <div className="field-group inventory-form__full">
                    <label className="field" htmlFor="inv-prod-cat">
                      Category / department
                    </label>
                    <select id="inv-prod-cat" value={prodCategory} onChange={(e) => setProdCategory(e.target.value)}>
                      {DEPARTMENT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field-group">
                    <label className="field" htmlFor="inv-prod-stock">
                      Initial quantity
                    </label>
                    <input
                      id="inv-prod-stock"
                      type="number"
                      min={0}
                      step={1}
                      value={prodStock}
                      onChange={(e) => setProdStock(e.target.value)}
                      placeholder="0"
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field" htmlFor="inv-prod-price">
                      Unit price
                    </label>
                    <input
                      id="inv-prod-price"
                      type="number"
                      min={0}
                      step="0.01"
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      placeholder="0"
                      required
                    />
                  </div>
                  <div className="field-group inventory-form__full">
                    <label className="field" htmlFor="inv-prod-supplier">
                      Supplier / source
                    </label>
                    <input
                      id="inv-prod-supplier"
                      value={prodSupplier}
                      onChange={(e) => setProdSupplier(e.target.value)}
                      autoComplete="off"
                      placeholder="Optional"
                    />
                  </div>
                  <div className="field-group">
                    <label className="field" htmlFor="inv-prod-date">
                      Date added
                    </label>
                    <input
                      id="inv-prod-date"
                      type="date"
                      value={prodDateAdded}
                      onChange={(e) => setProdDateAdded(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="actions">
                  <button type="submit" className="primary" disabled={productAddBusy}>
                    {productAddBusy ? 'Saving…' : 'Add to catalog'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="card card--admin">
            <div className="admin-section__head">
              <div className="admin-section__titles">
                <h2 className="admin-section__title">Product catalog</h2>
                <p className="admin-section__subtitle">All registered products and current stock levels.</p>
              </div>
              <button type="button" className="btn btn-secondary" onClick={load} disabled={loading}>
                {loading ? 'Loading…' : 'Refresh'}
              </button>
            </div>
            <div className="admin-section__body inventory-section__body--flush">
              {loading && products.length === 0 ? (
                <p className="muted admin-empty">Loading catalog…</p>
              ) : products.length === 0 ? (
                <div className="inventory-empty">
                  <p className="inventory-empty__title">No products yet</p>
                  <p className="inventory-empty__text muted">Add your first product using the form above.</p>
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="data-table inventory-table">
                    <thead>
                      <tr>
                        <th scope="col">Product</th>
                        <th scope="col">Category</th>
                        <th scope="col" className="data-table__num">In stock</th>
                        <th scope="col" className="data-table__num">Unit price</th>
                        <th scope="col">Supplier</th>
                        <th scope="col">Date added</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products.map((p) => (
                        <tr key={p._id}>
                          <td className="data-table__strong">{p.name}</td>
                          <td>
                            <span className="inventory-category-pill">{p.category}</span>
                          </td>
                          <td className="data-table__num">{p.stockQuantity}</td>
                          <td className="data-table__num">{fmtMoney(p.unitPrice)}</td>
                          <td className="muted">{p.supplier?.trim() ? p.supplier : '—'}</td>
                          <td>{fmtDisplayDate(p.dateAdded)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="card card--admin">
            <div className="admin-section__head">
              <div className="admin-section__titles">
                <h2 className="admin-section__title">Issue product</h2>
                <p className="admin-section__subtitle">
                  Record items taken by a team member. Select from the catalog to deduct stock automatically.
                </p>
              </div>
            </div>
            <div className="admin-section__body">
              <form onSubmit={handleIssue} className="inventory-form">
                <div className="inventory-form__grid">
                  <div className="field-group inventory-form__full">
                    <label className="field" htmlFor="inv-catalog">
                      Product from catalog
                    </label>
                    <select
                      id="inv-catalog"
                      value={issueProductId}
                      onChange={(e) => {
                        const v = e.target.value;
                        setIssueProductId(v);
                        const p = products.find((x) => String(x._id) === v);
                        setComponentName(p ? p.name : '');
                      }}
                    >
                      <option value="">— Enter manually —</option>
                      {products.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name} (stock: {p.stockQuantity})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field-group inventory-form__full">
                    <label className="field" htmlFor="inv-component">
                      Component name
                    </label>
                    <input
                      id="inv-component"
                      value={componentName}
                      onChange={(e) => setComponentName(e.target.value)}
                      autoComplete="off"
                      disabled={Boolean(issueProductId)}
                      placeholder={issueProductId ? 'Filled from catalog' : 'e.g. HDMI cable'}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field" htmlFor="inv-qty">
                      Quantity
                    </label>
                    <input
                      id="inv-qty"
                      type="number"
                      min={1}
                      step={1}
                      max={selectedCatalogProduct ? selectedCatalogProduct.stockQuantity : undefined}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      required
                    />
                    {selectedCatalogProduct ? (
                      <p className="inventory-field-hint muted">
                        Available: <strong>{selectedCatalogProduct.stockQuantity}</strong>
                      </p>
                    ) : null}
                  </div>
                  <div className="field-group">
                    <label className="field" htmlFor="inv-date">
                      Date taken
                    </label>
                    <input
                      id="inv-date"
                      type="date"
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field-group inventory-form__full">
                    <label className="field" htmlFor="inv-by">
                      Taken by
                    </label>
                    <select id="inv-by" value={takenBy} onChange={(e) => setTakenBy(e.target.value)} required>
                      <option value="">Select team member…</option>
                      {borrowers.map((b) => (
                        <option key={b._id} value={b._id}>
                          {b.name} ({b.email})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="actions">
                  <button type="submit" className="primary" disabled={addBusy}>
                    {addBusy ? 'Saving…' : 'Record issue'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="card card--admin">
            <div className="admin-section__head">
              <div className="admin-section__titles">
                <h2 className="admin-section__title">Issue records</h2>
                <p className="admin-section__subtitle">
                  Track issued items and update return quantities and dates.
                </p>
              </div>
              <button type="button" className="btn btn-secondary" onClick={load} disabled={loading}>
                {loading ? 'Loading…' : 'Refresh'}
              </button>
            </div>
            <div className="admin-section__body inventory-section__body--flush">
              {loading && rows.length === 0 ? (
                <p className="muted admin-empty">Loading records…</p>
              ) : rows.length === 0 ? (
                <div className="inventory-empty">
                  <p className="inventory-empty__title">No issue records</p>
                  <p className="inventory-empty__text muted">Issue a product using the form above.</p>
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="data-table inventory-table inventory-table--issues">
                    <thead>
                      <tr>
                        <th scope="col">Component</th>
                        <th scope="col">Status</th>
                        <th scope="col" className="data-table__num">Qty</th>
                        <th scope="col">Taken by</th>
                        <th scope="col" className="data-table__num">Returned</th>
                        <th scope="col">Return date</th>
                        <th scope="col">Issued</th>
                        <th scope="col"> </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <InventoryRow key={row._id} row={row} onSave={saveReturns} busy={busyId === row._id} />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </PageLayout>
  );
}

function InventoryRow({ row, onSave, busy }) {
  const [qr, setQr] = useState(row.quantityReturned ?? 0);
  const [rd, setRd] = useState(isoDateInput(row.returnDate));

  useEffect(() => {
    setQr(row.quantityReturned ?? 0);
    setRd(isoDateInput(row.returnDate));
  }, [row._id, row.quantityReturned, row.returnDate]);

  const status = returnStatus(row);
  const name = row.takenBy?.name || '—';
  const email = row.takenBy?.email || '';

  return (
    <tr>
      <td>
        <span className="data-table__strong">{row.componentName}</span>
        {row.productId ? (
          <span className="inventory-catalog-badge">Catalog</span>
        ) : null}
      </td>
      <td>
        <span className={`badge ${status.className}`}>{status.label}</span>
      </td>
      <td className="data-table__num">{row.quantity}</td>
      <td>
        <span className="inventory-person__name">{name}</span>
        {email ? <span className="inventory-person__email muted">{email}</span> : null}
      </td>
      <td className="data-table__num">
        <input
          type="number"
          className="inventory-table__input"
          min={0}
          max={row.quantity}
          step={1}
          value={qr}
          onChange={(e) => setQr(e.target.value)}
          aria-label="Quantity returned"
        />
      </td>
      <td>
        <input
          type="date"
          className="inventory-table__input inventory-table__input--date"
          value={rd}
          onChange={(e) => setRd(e.target.value)}
          aria-label="Return date"
        />
      </td>
      <td>{fmtDisplayDate(row.date)}</td>
      <td>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={busy}
          onClick={() => onSave(row, qr, rd)}
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
      </td>
    </tr>
  );
}
