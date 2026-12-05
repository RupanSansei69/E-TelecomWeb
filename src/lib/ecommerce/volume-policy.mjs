// Oferta comercial orientativa. No aplica un descuento automáticamente.
// Un cupón aprobado deberá validarse en servidor, con SKU, cantidad, vigencia y uso.
export function volumeOffer(quantity, enabled = false) {
  if (enabled !== true || !Number.isSafeInteger(quantity) || quantity < 1) return 0;
  if (quantity >= 30) return 20;
  if (quantity >= 20) return 15;
  if (quantity >= 10) return 10;
  return 0;
}
