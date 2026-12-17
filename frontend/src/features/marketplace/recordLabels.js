export const conditions = { M: 'Neuf (M)', NM: 'Comme neuf (NM)', 'VG+': 'Très bon (VG+)', VG: 'Bon (VG)', G: 'Correct (G)' }
export const currentYear = new Date().getFullYear()
const money = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
export const priceLabel = value => money.format(Number(value))
export const conditionLabel = value => conditions[value] || value
