const AVATAR_COUNT = 10;

/** The student's own avatar, or one of the bundled defaults picked by id. */
export function getStudentAvatar(avatarUrl: string | null | undefined, studentId: number) {
  if (avatarUrl) return avatarUrl;
  return `/avatars/avatar_${(studentId % AVATAR_COUNT) + 1}.svg`;
}
