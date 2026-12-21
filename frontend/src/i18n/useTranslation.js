import { useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { translate } from './translations';

/**
 * Access the active language and a translator function.
 *
 * `t(text)` looks up the English source string in the active language's
 * dictionary and returns the translation (falling back to the original text).
 * Use it for chrome that should re-render instantly when the language changes;
 * the <AutoTranslate /> runtime pass covers everything else automatically.
 */
export function useTranslation() {
  const { language, setLanguage } = useTheme();
  const t = useCallback((text) => translate(text, language), [language]);
  return { t, language, setLanguage };
}

export default useTranslation;
