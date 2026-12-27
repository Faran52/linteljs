import {
  type ReactNode,
  use,
  useEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  Text,
  View,
} from 'react-native';

import { HeaderHeightContext } from 'expo-router/react-navigation';

import { useStarterStyles } from '@styles/starter.styles';

import { useContactForm } from '@hooks/use-contact-form/useContactForm';

import { TextInput } from '@ui';

const ContactScreen = (): ReactNode => {
  const { t } = useTranslation();
  const { layout, text } = useStarterStyles();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const headerHeight = use(HeaderHeightContext) ?? 0;

  // A focused field scrolls only its caret into view, and Send sits below the message field.
  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      scrollRef.current?.scrollToEnd();
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const {
    fields,
    sent,
    failed,
    submitting,
    canSubmit,
    onSubmit,
  } = useContactForm((key) => {
    return t(key);
  });

  // Android lays the screen out above the keyboard only after `keyboardDidShow`.
  const onLayout = (): void => {
    if (Keyboard.isVisible()) {
      scrollRef.current?.scrollToEnd();
    }
  };

  const disabled = !canSubmit || submitting;
  const actionStyle = [layout.action, disabled && layout.actionDisabled];

  return (
    // iOS insets the scroll by the keyboard it overlaps; an edge-to-edge Android window does not resize for it.
    <KeyboardAvoidingView
      style={layout.screen}
      behavior="padding"
      enabled={Platform.OS === 'android'}
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView
        ref={scrollRef}
        onLayout={onLayout}
        style={layout.screen}
        contentContainerStyle={layout.page}
        role="main"
        tabIndex={0}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        <Text style={text.pageTitle}>{t('contact')}</Text>
        <Text style={text.lede}>{t('contactLede')}</Text>

        {sent
          ? (
              <Text style={text.sent} role="status">{t('contactSent')}</Text>
            )
          : (
              <View style={layout.form}>
                <TextInput {...fields.email} />
                <TextInput {...fields.message} />
                <Pressable
                  style={actionStyle}
                  role="button"
                  disabled={disabled}
                  onPress={onSubmit}
                >
                  <Text style={text.action}>{t('contactSend')}</Text>
                </Pressable>
                {failed ? <Text style={text.error} aria-live="polite">{t('contactSendFailed')}</Text> : null}
              </View>
            )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const unsubscribe = (): void => {
  // The answer never changes after mount.
};

const subscribe = (): (() => void) => {
  return unsubscribe;
};

// Client only: a static web render would build the form, whose devtools retry timer holds `expo export` open.
const ContactRoute = (): ReactNode => {
  const client = useSyncExternalStore(subscribe, () => {
    return true;
  }, () => {
    return false;
  });

  return client ? <ContactScreen /> : null;
};

export default ContactRoute;
