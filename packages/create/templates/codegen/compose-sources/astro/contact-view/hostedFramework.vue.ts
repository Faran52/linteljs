export const mockIsland = (): void => {
  vi.mock('@views/contact/ContactIsland.vue', () => {
    const island = { default: vi.fn() };

    return island;
  });
};
