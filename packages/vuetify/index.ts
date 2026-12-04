import { resolveTheme, type Session } from '@data-fair/lib-vue/session.js'
import { VuetifyOptions } from 'vuetify'
import { fr, en } from 'vuetify/locale'

const baseColors = {
  primary: '#1E88E5', // blue.darken1
  secondary: '#42A5F5', // blue.lighten1,
  accent: '#FF9800', // orange.base
  error: '#FF5252', // red.accent2
  info: '#2196F3', // blue.base
  success: '#4CAF50', // green.base
  warning: '#E91E63', // pink.base
  admin: '#E53935' // red.darken1
}
const baseDarkColors = {
  primary: '#2196F3', // blue.base
  success: '#00E676' // green.accent3
}

export function vuetifySessionOptions (session: Session, cspNonce?: string): VuetifyOptions {
  if (!session.site.value) throw new Error('vuetifySessionOptions requires fetching site info in session util')
  const colors = { ...baseColors, ...session.site.value?.colors }
  const themeName = session.fullSite.value
    ? resolveTheme(session.theme.value, session.fullSite.value)
    : 'default'
  return {
    ssr: false,
    locale: {
      locale: session.lang.value,
      messages: { fr, en }
    },
    theme: {
      cspNonce,
      defaultTheme: themeName,
      themes: {
        [themeName]: {
          dark: session.site.value?.dark,
          colors,
          variables: {
            // deactivate automatic partial transparencies
            // best to control colors precisely and ensure sufficient contrast for readability
            'high-emphasis-opacity': 1,
            'medium-emphasis-opacity': 0.87
          }
        }
      }
    },
    defaults: vuetifyDefaults(session.lang.value)
  }
}

export function vuetifyDefaults (lang: string): NonNullable<VuetifyOptions['defaults']> {
  return {
    // no reserved messages area under a field unless a message shows: spacing comes from the layout
    // only the VInput based fields declare hideDetails, so only they read this global default
    global: {
      hideDetails: 'auto'
    },
    VCard: {
      // white card with light grey border by default
      variant: 'flat',
      border: 'sm'
    },
    VColorPicker: {
      mode: 'hex'
    },
    VColorInput: {
      // the text-field input is sufficient
      hideInputs: true
    },
    VCheckbox: {
      color: 'primary'
    },
    VSwitch: {
      color: 'primary'
    },
    VAutocomplete: {
      autocomplete: 'suppress'
    },
    VSelect: {
      autocomplete: 'suppress'
    },
    VCombobox: {
      autocomplete: 'suppress'
    },
    VTimePicker: {
      // vuetify defaults to 'ampm' whatever the locale; it is only the convention in english
      format: lang === 'en' ? 'ampm' : '24hr'
    }
  }
}

// TODO: deprecate this in favor of sessionVuetifyOptions
export function defaultOptions (searchParams: Record<string, string>, darkCookie = false, locale: string = 'fr'):VuetifyOptions {
  // console.warn('vuetify.defaultOptions is deprecated, use vuetifySessionOptions')

  const dark = searchParams?.dark ? searchParams.dark === 'true' : darkCookie

  const searchParamsColors: Record<string, string> = {}
  for (const colorCode of ['primary', 'secondary']) {
    if (searchParams?.[colorCode]) searchParamsColors[colorCode] = searchParams[colorCode]
  }

  const lightColors = { ...baseColors, ...searchParamsColors }
  const darkColors = { ...baseColors, ...baseDarkColors, ...searchParamsColors }

  const defaultTheme = dark ? 'dark' : 'light'

  return {
    ssr: false,
    locale: {
      locale,
      messages: { fr, en }
    },
    theme: {
      defaultTheme,
      themes: {
        light: {
          dark: false,
          colors: lightColors
        },
        dark: {
          dark: true,
          colors: darkColors
        }
      }
    },
    defaults: {
      VCard: {
        // grey outlined card by default
        variant: 'outlined',
        style: 'border-color: rgba(var(--v-theme-on-surface), var(--v-focus-opacity)) !important;'
      },
      VColorPicker: {
        mode: 'hex'
      },
      VCheckbox: {
        color: 'primary'
      },
      VSwitch: {
        color: 'primary'
      }
    }
  }
}
