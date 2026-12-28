export class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}

const FS_ERRORS = {
  ENOENT: [404, 'That file or folder no longer exists.'],
  ENOTDIR: [400, 'That path is not a folder.'],
  EISDIR: [400, 'That path is a folder, not a file.'],
  EEXIST: [409, 'Something with that name already exists here.'],
  ENOTEMPTY: [409, 'A folder with that name already exists here.'],
  EACCES: [403, 'Permission denied. Check that PUID and PGID match the owner of these files.'],
  EPERM: [403, 'Permission denied. Check that PUID and PGID match the owner of these files.'],
  EROFS: [403, 'This share is mounted read-only.'],
  ENOSPC: [507, 'There is no space left on this disk.'],
  EDQUOT: [507, 'The disk quota has been reached.'],
  ENAMETOOLONG: [400, 'That name is too long.'],
  ELOOP: [400, 'That link points back to itself.'],
};

/** Turn any thrown value into a { status, message, extra } that is safe to show. */
export function describe(e) {
  if (e instanceof HttpError) return { status: e.status, message: e.message, extra: e.extra };
  const known = FS_ERRORS[e?.code];
  if (known) return { status: known[0], message: known[1] };
  console.error(e);
  return { status: 500, message: 'Something went wrong. The container log has the details.' };
}
