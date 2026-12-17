// Whether the phone layout is showing (the width where the sidebar gives way
// to the phone bar and menu), kept up to date as the window changes, so
// pages can show rows instead of a grid of covers on a phone.

const query = typeof matchMedia === "function" ? matchMedia("(max-width: 720px)") : null;

export const phone = $state({ on: query?.matches ?? false });

query?.addEventListener("change", (e) => (phone.on = e.matches));
