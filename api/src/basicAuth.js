import { timingSafeEqual } from 'node:crypto';

function safeEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  // timingSafeEqual requires equal-length buffers; a length mismatch alone
  // is not sensitive here (it's not an oracle for a secret's length, just
  // "wrong"), so a plain false is fine before falling into the real compare.
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

// Protects the API with HTTP Basic Auth when AUTH_USER + AUTH_PASSWORD are
// both set; a no-op otherwise, matching nginx's auth_basic behavior in
// scripts/start.js so dev mode (API without nginx in front) is covered too.
export function basicAuth(req, res, next) {
  const user = process.env.AUTH_USER;
  const pass = process.env.AUTH_PASSWORD;
  if (!user || !pass) return next();

  const header = req.headers.authorization || '';
  const [scheme, encoded] = header.split(' ');
  if (scheme === 'Basic' && encoded) {
    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    const sep = decoded.indexOf(':');
    if (sep !== -1) {
      const reqUser = decoded.slice(0, sep);
      const reqPass = decoded.slice(sep + 1);
      if (safeEqual(reqUser, user) && safeEqual(reqPass, pass)) return next();
    }
  }

  res.set('WWW-Authenticate', 'Basic realm="Web Analytics"');
  res.status(401).send('Authentication required');
}
