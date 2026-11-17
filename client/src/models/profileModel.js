/** Map a profiles row; roles are preserved and timestamps remain ISO strings. */
export function mapProfile(row) {
  return {
    userId: row.user_id,
    displayName: row.display_name,
    role: row.role,
    avatarUrl: row.avatar_url ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}
