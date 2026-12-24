// Maps the bare 'three' specifier to the vendored build for node tests.
export async function resolve(specifier, context, next) {
  if (specifier === 'three') {
    return {
      url: new URL('../game/vendor/three.module.min.js', import.meta.url).href,
      shortCircuit: true,
    };
  }
  return next(specifier, context);
}
