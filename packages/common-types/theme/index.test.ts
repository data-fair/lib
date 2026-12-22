import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { defaultTheme, fillTheme, getColorsWarnings, getSiteColorsWarnings, readableOptions, hcReadableOptions, type Theme } from './index.js'

const base = defaultTheme as unknown as Theme
const withText = (color: string) => ({ ...base.colors, 'on-background': color, 'on-surface': color })
const attenuated = (warnings: string[]) => warnings.filter(w => w.includes('87%'))

describe('contrast warnings of a theme', () => {
  it('has no attenuated text warning on the four default themes', () => {
    const theme = { ...fillTheme(base, base), dark: true, hc: true, hcDark: true }
    assert.deepEqual(attenuated(getSiteColorsWarnings('en', theme)), [])
  })

  it('warns once, apart, about a text colour readable at full opacity only', () => {
    // #707070 on white: 4.95 at full opacity, under 4.5 at 87%
    const warnings = getColorsWarnings('en', withText('#707070'), 'default', readableOptions)
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /#707070.*is readable at full opacity.*87%.*background \(#FAFAFA\); surface \(#FFFFFF\)/)
  })

  it('does not repeat the warning of a colour already unreadable at full opacity', () => {
    const warnings = getColorsWarnings('en', withText('#999999'), 'default', readableOptions)
    assert.equal(warnings.length, 1)
    assert.deepEqual(attenuated(warnings), [])
  })

  it('uses the AAA threshold in high contrast, and speaks french', () => {
    // #505050 on white: 8.06 at full opacity, under 7 at 87%
    assert.deepEqual(attenuated(getColorsWarnings('en', withText('#505050'), 'default', readableOptions)), [])
    const warnings = getColorsWarnings('fr', withText('#505050'), 'hc', hcReadableOptions)
    assert.equal(warnings.filter(w => w.includes('87 %')).length, 1)
  })
})
