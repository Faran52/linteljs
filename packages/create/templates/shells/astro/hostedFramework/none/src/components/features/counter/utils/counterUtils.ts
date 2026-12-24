import { $count, addOne } from '@store/counter/counterStore';

// The page is static: this shows the count in each element marked for it, and wires each button that adds.
export const startCounter = (): void => {
  document.querySelectorAll('[data-count]')
    .forEach((element) => {
      $count.subscribe((count) => {
        element.textContent = String(count);
      });
    });

  document.querySelectorAll('[data-add]')
    .forEach((button) => {
      button.addEventListener('click', addOne);
    });
};
