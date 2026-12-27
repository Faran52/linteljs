import { renderToString } from 'react-dom/server';
import {
  DeviceEventEmitter,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';

import {
  act,
  fireEvent,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import i18next from 'i18next';

import { useSubmitContact } from '@apis/contact';

import { renderScreen } from '@mocks/renderScreen';

import { languages, resources } from '@/i18n/config';

import ContactScreen from './app/(tabs)/contact';

import type * as ContactApi from '@apis/contact';

jest.mock('@apis/contact', () => {
  const mocked = { useSubmitContact: jest.fn() };

  return mocked;
});

const actual = jest.requireActual<typeof ContactApi>('@apis/contact');

const fill = async (label: string, value: string): Promise<void> => {
  const field = screen.getByLabelText(label);

  await fireEvent.changeText(field, value);
  await fireEvent(field, 'blur');
};

const last = languages.at(-1)?.id ?? 'en';

describe('the contact screen', () => {
  beforeEach(() => {
    jest.mocked(useSubmitContact).mockImplementation(actual.useSubmitContact);
  });

  afterEach(async () => {
    await act(async () => {
      await i18next.changeLanguage('en');
    });
  });

  it('renders nothing on a server, so a static render builds no form to leave a timer running', () => {
    const html = renderToString(<ContactScreen />);

    expect(html).toBe('');
  });

  it('speaks the language chosen, its rules included', async () => {
    await renderScreen(<ContactScreen />);

    await act(async () => {
      await i18next.changeLanguage(last);
    });

    const { common } = resources[last];
    await fill(common.contactEmail, 'not-an-address');

    const shown = [
      common.contact,
      common.contactLede,
      common.contactSend,
      common.contactEmailInvalid,
    ];

    for (const text of shown) {
      const element = await screen.findByText(text);
      expect(element).toBeTruthy();
    }
  });

  it('refuses what the rules refuse, and says why beside the field', async () => {
    await renderScreen(<ContactScreen />);
    await fill('Email', 'not-an-address');

    const element = await screen.findByText('Enter a valid email address.');
    expect(element).toBeTruthy();
  });

  it('flags only the field that was left', async () => {
    await renderScreen(<ContactScreen />);
    await fill('Email', 'not-an-address');
    await screen.findByText('Enter a valid email address.');

    const untouched = screen.queryByText('Write a message of at least ten characters.');
    expect(untouched).toBeNull();
  });

  it('clears an error as soon as the value is valid', async () => {
    await renderScreen(<ContactScreen />);
    await fill('Email', 'not-an-address');
    await screen.findByText('Enter a valid email address.');
    await fireEvent.changeText(screen.getByLabelText('Email'), 'someone@example.com');

    await waitFor(() => {
      const stale = screen.queryByText('Enter a valid email address.');

      expect(stale).toBeNull();
    });
  });

  it('lets a send name the field still missing, then holds the button until it is fixed', async () => {
    await renderScreen(<ContactScreen />);
    await fill('Email', 'someone@example.com');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));

    const element = await screen.findByText('Write a message of at least ten characters.');
    expect(element).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Send' });
    expect(button).toBeDisabled();
  });

  it('sends once both fields are valid', async () => {
    await renderScreen(<ContactScreen />);
    await fill('Email', 'someone@example.com');
    await fill('Message', 'Ten characters, at least.');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));

    const element = await screen.findByRole('status');
    expect(element).toHaveTextContent(resources.en.common.contactSent);
  });

  it('says a send failed, keeps what was typed and sends on the retry', async () => {
    const submit = jest.fn<ReturnType<ReturnType<typeof useSubmitContact>>, []>();

    submit.mockRejectedValueOnce(new Error('unreachable'));
    submit.mockResolvedValueOnce({ status: 200 });
    jest.mocked(useSubmitContact).mockReturnValue(submit);
    await renderScreen(<ContactScreen />);
    await fill('Email', 'someone@example.com');
    await fill('Message', 'Ten characters, at least.');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));

    const failure = await screen.findByText('Your message was not sent. Try again.');
    const typed = screen.getByDisplayValue('someone@example.com');

    expect(failure).toHaveProp('aria-live', 'polite');
    expect(typed).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));

    const element = await screen.findByRole('status');
    const stale = screen.queryByText('Your message was not sent. Try again.');

    expect(element).toBeTruthy();
    expect(stale).toBeNull();
  });

  it('is the one main landmark on the page, and a keyboard can reach its scroll', async () => {
    await renderScreen(<ContactScreen />);

    const landmarks = screen.container.queryAll((node) => {
      return node.props.role === 'main';
    });
    expect(landmarks).toHaveLength(1);
    expect(landmarks[0]).toHaveProp('tabIndex', 0);
    // iOS offsets a padded scroll view's content in RTL, so the padding sits on its content.
    expect(landmarks[0]).not.toHaveStyle({ paddingHorizontal: 24 });
  });

  it('scrolls Send into view once the keyboard is up', async () => {
    const scrollToEnd = jest.spyOn(ScrollView.prototype, 'scrollToEnd');
    await renderScreen(<ContactScreen />);

    await act(() => {
      DeviceEventEmitter.emit('keyboardDidShow', {});
    });

    expect(scrollToEnd).toHaveBeenCalledTimes(1);
  });

  it('scrolls again once the screen is laid out above the keyboard, and not without one', async () => {
    const scrollToEnd = jest.spyOn(ScrollView.prototype, 'scrollToEnd').mockClear();
    const isVisible = jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
    const layout = {
      nativeEvent: {
        layout: {
          x: 0,
          y: 0,
          width: 390,
          height: 400,
        },
      },
    };
    await renderScreen(<ContactScreen />);
    const [landmark] = screen.container.queryAll((node) => {
      return node.props.role === 'main';
    });

    if (landmark === undefined) {
      throw new Error('the page has no main landmark');
    }

    await fireEvent(landmark, 'layout', layout);
    expect(scrollToEnd).not.toHaveBeenCalled();

    isVisible.mockReturnValue(true);
    await fireEvent(landmark, 'layout', layout);
    expect(scrollToEnd).toHaveBeenCalledTimes(1);

    isVisible.mockRestore();
  });

  it.each<typeof Platform.OS>(['android', 'ios'])('stays clear of the keyboard below its header on %s', async (os) => {
    const platform = jest.replaceProperty(Platform, 'OS', os);
    const avoiding = jest.spyOn(KeyboardAvoidingView.prototype, 'render');

    await renderScreen(
      <HeaderHeightContext value={64}>
        <ContactScreen />
      </HeaderHeightContext>,
    );

    const views: unknown[] = avoiding.mock.contexts;
    const [view] = views;

    expect(view).toMatchObject({
      props: {
        behavior: 'padding',
        enabled: os === 'android',
        keyboardVerticalOffset: 64,
      },
    });

    platform.restore();
    avoiding.mockRestore();
  });
});
