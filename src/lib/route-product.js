/**
 * Explicit route-to-product lookup shared by Navbar and SiteFooter.
 * Every route not under a product prefix resolves explicitly to 'company'.
 *
 * @param {string} pathname
 * @returns {'company' | 'studo' | 'parisarlekhan' | 'vidcompressor'}
 */
export function resolveRouteProduct(pathname = '/') {
  const path = pathname || '/';
  if (path.startsWith('/offers')) {
    return 'studo';
  }
  if (path.startsWith('/vidcompressor')) {
    return 'vidcompressor';
  }
  if (
    path.startsWith('/tools') ||
    path.startsWith('/smart-assignment')
  ) {
    return 'parisarlekhan';
  }
  return 'company';
}
