import { Link } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { ROUTES } from '@/constants/routes';
import { SIGN_IN_COPY, SIGN_IN_LAYOUT } from '@/constants/sign-in';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** "By continuing you agree to the Terms and Privacy Policy." — links render as <a> on web. */
export function LegalFooter() {
  const theme = useTheme();
  const linkStyle = [styles.link, { color: theme.text }];

  return (
    <Text style={[styles.footer, { color: theme.textSecondary }]}>
      {SIGN_IN_COPY.legalPrefix}
      <Link href={ROUTES.terms} role="link" style={linkStyle}>
        {SIGN_IN_COPY.terms}
      </Link>
      {SIGN_IN_COPY.legalJoiner}
      <Link href={ROUTES.privacy} role="link" style={linkStyle}>
        {SIGN_IN_COPY.privacy}
      </Link>
      {SIGN_IN_COPY.legalSuffix}
    </Text>
  );
}

const styles = StyleSheet.create({
  footer: {
    fontFamily: Fonts.sans,
    fontSize: SIGN_IN_LAYOUT.footerFontSize,
    textAlign: 'center',
  },
  link: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
