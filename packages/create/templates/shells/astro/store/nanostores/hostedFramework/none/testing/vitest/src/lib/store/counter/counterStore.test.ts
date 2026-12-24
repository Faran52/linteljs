import { $count, addOne } from './counterStore';

describe('the counter store', () => {
  it('starts at zero, and tells its listeners of each count', () => {
    const heard: number[] = [];
    const stop = $count.subscribe((count) => {
      heard.push(count);
    });

    addOne();
    addOne();
    stop();

    expect(heard).toEqual([
      0,
      1,
      2,
    ]);
  });
});
