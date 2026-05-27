export function taskStatusBadgeClass(status) {
  if (status === 'completed') return 'completed';
  if (status === 'ongoing') return 'ongoing';
  return 'accepted';
}

export function taskStatusLabel(status) {
  if (status === 'completed') return 'Completed';
  if (status === 'ongoing') return 'Ongoing';
  return 'Accepted';
}
