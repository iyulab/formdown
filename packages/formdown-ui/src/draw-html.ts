/** Carries the author's styles from the generator to {@link drawHtml}. */
export const STYLE_ATTRIBUTE = 'data-formdown-style'

/**
 * Puts the form's HTML into `container` and sets what its author wrote about looks — a field's `width`, a form's `gap`,
 * a `style` — as properties. As `style` attributes they would be dropped by a page whose content security policy
 * allows no inline styles. A `style` inside HTML of the body is that HTML's own, and the page's policy decides on it.
 */
export function drawHtml(container: Element, html: string): void {
  container.innerHTML = html
  for (const element of container.querySelectorAll<HTMLElement>(`[${STYLE_ATTRIBUTE}]`)) {
    element.style.cssText = element.getAttribute(STYLE_ATTRIBUTE)!
    element.removeAttribute(STYLE_ATTRIBUTE)
  }
}
