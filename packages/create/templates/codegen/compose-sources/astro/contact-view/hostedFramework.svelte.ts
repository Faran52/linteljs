export const mockIsland = (): void => {
  vi.mock('@views/contact/ContactIsland.svelte', () => {
    const island = { default: vi.fn() };

    return island;
  });
};
