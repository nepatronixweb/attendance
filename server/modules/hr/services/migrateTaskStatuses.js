import mongoose from 'mongoose';

/**
 * One-time style migration: legacy pending/done → accepted/completed.
 * Safe to run on every startup (updates only matching docs).
 */
export async function migrateLegacyTaskStatuses() {
  const db = mongoose.connection.db;
  if (!db) return;
  const col = db.collection('dailytasks');
  const r1 = await col.updateMany({ status: 'pending' }, { $set: { status: 'accepted' } });
  const r2 = await col.updateMany({ status: 'done' }, { $set: { status: 'completed' } });
  await col.updateMany({ timeDue: { $exists: false } }, { $set: { timeDue: '' } });
  await col.updateMany({ startedAt: { $exists: false } }, { $set: { startedAt: null } });
  await col.updateMany({ completedAt: { $exists: false } }, { $set: { completedAt: null } });
  if (r1.modifiedCount || r2.modifiedCount) {
    console.log(
      `[hr] Task status migration: ${r1.modifiedCount} pending→accepted, ${r2.modifiedCount} done→completed`
    );
  }
}
