export function extractList(data, keys) {
  if (Array.isArray(data)) return data

  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key]
  }

  throw new Error('Format de réponse API non reconnu.')
}

export function recordId(record) {
  return String(record?._id ?? record?.id ?? '')
}

export function isRead(notification) {
  return Boolean(
    notification.isRead ??
    notification.read ??
    notification.readAt ??
    false
  )
}

export function formatPrice(price) {
  if (price == null || !Number.isFinite(Number(price))) return 'Prix indisponible'

  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR'
  }).format(Number(price))
}

export function formatDate(value) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return ''

  return date.toLocaleString('fr-FR')
}

export async function loadFavorites(data, request, signal) {
  const rows = extractList(data, [
    'wishlist', 'favorites', 'records', 'items', 'data'
  ])

  const records = await Promise.all(rows.map(async row => {
    const record = row.record ?? row.recordId ?? row

    if (typeof record === 'string') {
      try {
        const response = await request(
          '/api/records/' + encodeURIComponent(record), { signal }
        )
        return response.data
      } catch (error) {
        if (error.status === 404) return null
        throw error
      }
    }

    return record
  }))

  return records.filter(Boolean)
}

export function loadNotifications(data) {
  return extractList(data, ['notifications', 'items', 'data'])
}

export function loadAdminRecords(data) {
  return extractList(data, ['records', 'items', 'data'])
}

export function accountError(error) {
  switch (error.status) {
    case 401: return 'Veuillez vous reconnecter.'
    case 403: return 'Vous ne disposez pas des autorisations nécessaires.'
    case 404: return 'Cet élément est introuvable.'
    case 409: return 'Cette action a déjà été effectuée.'
    case 429: return 'Trop de tentatives. Réessayez plus tard.'
    default: return 'Une erreur est survenue. Veuillez réessayer.'
  }
}
