import 'react-native';

// react-native-web accepts `tabIndex` (used to move focus to a heading); the native typings omit it.
declare module 'react-native' {
  interface TextProps {
    tabIndex?: 0 | -1;
  }
}
