export const mockIsland = (): void => {
  vi.mock('@views/contact/ContactIsland', () => {
    const island = { ContactIsland: vi.fn() };

    return island;
  });
};
