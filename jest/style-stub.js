// Jest can't load CSS files. Any `import '...css'` in app code resolves to
// this empty module during tests. (Styles only matter on web, not in tests.)
module.exports = {};
