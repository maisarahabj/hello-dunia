/** Map a worlds row to the frontend shape. Missing active flags stay inactive. */
export function mapWorld(row) {
  return {
    worldId: row.world_id,
    title: row.title,
    description: row.description ?? '',
    sequenceNo: row.sequence_no,
    isActive: row.is_active === true,
  }
}
