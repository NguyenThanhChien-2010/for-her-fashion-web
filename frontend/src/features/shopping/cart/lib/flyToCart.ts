export async function flyToCart(button: HTMLElement, imageUrl: string | undefined, onArrival: () => void) {
  const cart = document.querySelector<HTMLElement>("[data-cart-target]");
  if (!cart?.animate || !imageUrl || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const start = button.getBoundingClientRect();
  const end = cart.getBoundingClientRect();
  if (!end.width || start.bottom <= 0 || start.top >= window.innerHeight) return;

  const x = start.left + start.width / 2;
  const y = start.top + start.height / 2;
  const dx = end.left + end.width / 2 - x;
  const dy = end.top + end.height / 2 - y;
  const preview = new Image();
  preview.alt = "";
  preview.src = imageUrl;
  preview.className = "pointer-events-none fixed z-[100] size-[64px] border-2 border-white bg-white object-cover shadow-lg";
  preview.style.left = `${x - 32}px`;
  preview.style.top = `${y - 32}px`;
  document.body.append(preview);

  try {
    // Round the thumbnail first, then follow a quadratic arc into the bag.
    const frames = Array.from({ length: 31 }, (_, index) => {
      const t = index / 30;
      const lift = Math.min(1, t * 5);
      const travel = Math.max(0, (t - 0.2) / 0.8);
      const left = dx * travel * travel;
      const top = dy * travel * (2 - travel) - 48 * lift * (1 - travel);
      const scale = 0.45 + 0.55 * lift - 0.85 * travel;
      return {
        transform: `translate(${left}px, ${top}px) scale(${scale})`,
        borderRadius: `${8 + 42 * lift}%`,
        opacity: Math.min(lift * 2, (1 - t) * 10, 1),
      };
    });
    await preview.animate(frames, { duration: 1060, easing: "ease-in-out" }).finished;
    preview.remove();
    if (cart.isConnected) {
      onArrival();
      await cart.animate([
        { transform: "scale(1)" },
        { transform: "translateY(-4px) scale(1.18)" },
        { transform: "scale(1)" },
      ], { duration: 240, easing: "ease-out" }).finished;
    }
  } catch {
    // A cancelled animation must not suppress the successful cart update.
  } finally {
    if (preview.isConnected) preview.remove();
  }
}
