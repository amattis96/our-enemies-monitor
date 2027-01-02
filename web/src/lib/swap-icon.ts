/** Shows one of the icons that SwapIcon.astro put in a button. */
export function swapIcon(button: Element, name: string) {
  for (const icon of button.querySelectorAll<SVGElement>("[data-icon]"))
    icon.toggleAttribute("hidden", icon.dataset.icon !== name);
}
