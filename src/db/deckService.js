import { db, generateId } from './db';

export async function getAllFolders() {
  const rows = await db.folders.toArray();
  return rows.filter((f) => !f.isDeleted).sort((a, b) => a.createdAt - b.createdAt);
}

export async function createFolder(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) throw new Error('Tên folder không được để trống.');
  const now = Date.now();
  const folder = {
    id: generateId(),
    name: trimmed,
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  };
  await db.folders.add(folder);
  return folder;
}

export async function updateFolder(id, name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) throw new Error('Tên folder không được để trống.');
  const now = Date.now();
  await db.folders.update(id, { name: trimmed, updatedAt: now });
  return db.folders.get(id);
}

export async function deleteFolder(id) {
  const now = Date.now();
  await db.transaction('rw', db.folders, db.decks, async () => {
    await db.folders.update(id, { isDeleted: true, updatedAt: now });
    const decks = await db.decks.where('folderID').equals(id).toArray();
    await Promise.all(
      decks.map((d) => db.decks.update(d.id, { folderID: null, updatedAt: now }))
    );
  });
}

export async function getAllDecks() {
  const rows = await db.decks.toArray();
  return rows.filter((d) => !d.isDeleted).sort((a, b) => b.createdAt - a.createdAt);
}

export async function getDeckById(id) {
  if (!id) return null;
  const deck = await db.decks.get(id);
  if (!deck || deck.isDeleted) return null;
  return deck;
}

export async function createDeck({
  name,
  description = '',
  folderID = null,
  icon = 'BookOpen',
  color = '#7C3AED',
}) {
  const trimmed = String(name || '').trim();
  if (!trimmed) throw new Error('Tên bộ từ không được để trống.');
  const now = Date.now();
  const deck = {
    id: generateId(),
    folderID: folderID || null,
    name: trimmed,
    description: String(description || '').trim(),
    icon: icon || 'BookOpen',
    color: color || '#7C3AED',
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  };
  await db.decks.add(deck);
  return deck;
}

export async function updateDeck(id, updates) {
  const now = Date.now();
  const clean = { updatedAt: now };
  if (updates.name !== undefined) {
    const trimmed = String(updates.name).trim();
    if (!trimmed) throw new Error('Tên bộ từ không được để trống.');
    clean.name = trimmed;
  }
  if (updates.description !== undefined) clean.description = String(updates.description).trim();
  if (updates.folderID !== undefined) clean.folderID = updates.folderID || null;
  if (updates.icon !== undefined) clean.icon = updates.icon;
  if (updates.color !== undefined) clean.color = updates.color;
  await db.decks.update(id, clean);
  return db.decks.get(id);
}

export async function deleteDeck(id) {
  const now = Date.now();
  await db.transaction('rw', db.decks, db.vocabs, async () => {
    await db.decks.update(id, { isDeleted: true, updatedAt: now });
    const vocabs = await db.vocabs.where('deckId').equals(id).toArray();
    await Promise.all(
      vocabs.map((v) => db.vocabs.update(v.id, { isDeleted: true, updatedAt: now }))
    );
  });
}
