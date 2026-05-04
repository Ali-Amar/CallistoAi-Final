const mimeTypes = {
  json: 'application/json',
  txt: 'text/plain',
};

function getType(filename) {
  if (!filename) return null;
  const extension = String(filename).toLowerCase().split('.').pop();
  return mimeTypes[extension] || 'application/octet-stream';
}

function lookup(pathLike) {
  return getType(pathLike);
}

function getExtension(type) {
  if (!type) return null;
  const lowerType = String(type).toLowerCase();
  if (lowerType.includes('json')) return 'json';
  if (lowerType.includes('text/plain')) return 'txt';
  return null;
}

function contentType(typeOrPath) {
  const type = String(typeOrPath || '');
  if (type.includes('/')) return type;
  const lookedUp = lookup(typeOrPath);
  return lookedUp || null;
}

function define() {
  return undefined;
}

module.exports = {
  getType,
  lookup,
  contentType,
  charsets: {
    lookup(type) {
      const t = String(type || '').toLowerCase();
      if (t.startsWith('text/')) return 'UTF-8';
      if (t === 'application/json' || t.endsWith('+json')) return 'UTF-8';
      return undefined;
    },
  },
  getExtension,
  define,
};

