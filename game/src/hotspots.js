// Readable props (DESIGN §14): each documents.js entry with a matching props.js spot gets an
// E hotspot. Classified ones don't open; they only say so.
import { DOCS } from './documents.js';

export function addDocumentSpots(spots, interact, docs, hud) {
  for (const [id, doc] of Object.entries(DOCS)) {
    if (!spots[id]) continue;
    interact.addSpot(spots[id], doc.label, () => {
      if (doc.classified) hud.say({ ru: 'СЕКРЕТНО. Доступ запрещён.', en: 'CLASSIFIED. Access denied.' }, 3);
      else docs.open(doc);
    });
  }
}
