/** Map a levels row while preserving its globally unique level and world IDs. */
export function mapLevel(row) {
  return {
    levelId: row.level_id,
    worldId: row.world_id,
    title: row.title,
    description: row.description ?? '',
    sequenceNo: row.sequence_no,
    isActive: row.is_active === true,
  }
}
