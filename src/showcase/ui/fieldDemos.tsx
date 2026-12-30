/** Forms, dates, phone numbers and every input. */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { createSyzygyTimestamp, ValidationResult } from 'syzygy-foundation-rn';
import type { ValidationRule } from 'syzygy-foundation-rn';
import {
  CheckboxInput,
  CurrencyInput,
  DatePickerField,
  DEFAULT_PHONE_COUNTRIES,
  Dropdown,
  FormattedDateText,
  FormField,
  OTPInput,
  PasswordStrengthIndicator,
  PhoneInput,
  PrimaryButton,
  QuantityStepper,
  RadioButtonInput,
  SearchInput,
  SecureInput,
  SegmentedControl,
  SliderInput,
  spacing,
  SyzygyDateFormatter,
  TagInput,
  TextArea,
  TextInput,
  TimePickerField,
  ToggleSwitch,
} from 'syzygy-ui-rn';
import type { PhoneCountry } from 'syzygy-ui-rn';

import { ChoicePicker } from '../../components/ChoicePicker';
import { Group, Result } from '../parts';

const styles = StyleSheet.create({ stack: { gap: spacing.md } });

const rule = (check: (value: string) => boolean, message: string): ValidationRule<string> => ({
  validate: (value) =>
    check(value) ? ValidationResult.valid() : ValidationResult.invalid([message]),
});

export const EMAIL_RULES = [
  rule((v) => v.length > 0, 'Enter an email'),
  rule((v) => v.includes('@'), 'An email needs an @'),
];

export function FormDemo(): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  return (
    <View style={styles.stack}>
      <PrimaryButton title="Submit" onPress={() => setSubmitted(true)} />
      <FormField label="Contact" value={email} rules={EMAIL_RULES} showErrors={submitted}>
        <TextInput label="Email" autoCapitalize="none" value={email} onChangeText={setEmail} />
      </FormField>
    </View>
  );
}

/** A fixed "now", so the relative text is always the same. */
const NOW = createSyzygyTimestamp(Date.UTC(2030, 0, 15, 12));
const EARLIER = createSyzygyTimestamp(Date.UTC(2030, 0, 15, 9));
const LOCALES = { 'en-US': 'English', 'de-DE': 'Deutsch', 'ja-JP': '日本語' } as const;
type Locale = keyof typeof LOCALES;

export function DateDemo(): React.JSX.Element {
  const [locale, setLocale] = useState<Locale>('en-US');
  const formatter = new SyzygyDateFormatter({ locale });

  return (
    <View style={styles.stack}>
      <ChoicePicker
        label="Language"
        options={Object.keys(LOCALES) as Locale[]}
        optionTitle={(option) => LOCALES[option]}
        selection={locale}
        onSelectionChange={setLocale}
      />
      {(['short', 'medium', 'time', 'relative'] as const).map((dateStyle) => (
        <FormattedDateText
          key={dateStyle}
          timestamp={EARLIER}
          now={NOW}
          dateStyle={dateStyle}
          formatter={formatter}
        />
      ))}
      <DatePickerField label="Delivery date" date={EARLIER.toDate()} formatter={formatter} />
    </View>
  );
}

export function PhoneDemo(): React.JSX.Element {
  const [number, setNumber] = useState('9876543210');
  const [country, setCountry] = useState<PhoneCountry>(DEFAULT_PHONE_COUNTRIES[0]);
  return (
    <PhoneInput
      value={number}
      onChangeText={setNumber}
      selectedCountryCode={country.code}
      onCountryChange={setCountry}
    />
  );
}

const SIZES = ['Small', 'Medium', 'Large'];
const DRINKS = ['Tea', 'Milk', 'Ice'];
const same = (text: string): string => text;

function TextFields(): React.JSX.Element {
  const [text, setText] = useState('');
  const [password, setPassword] = useState('');
  const [query, setQuery] = useState('');
  const [searched, setSearched] = useState('');
  return (
    <Group title="Text">
      <TextInput label="Name" value={text} onChangeText={setText} maxLength={20} />
      <TextInput label="With an error" value="" error="Enter a value" />
      <TextInput label="Disabled" value="Cannot be changed" editable={false} />
      <SecureInput label="Password" value={password} onChangeText={setPassword} />
      <PasswordStrengthIndicator password={password} />
      <TextArea label="Notes" value={text} onChangeText={setText} minLines={2} />
      <SearchInput value={query} onChangeText={setQuery} onSearchTextChanged={setSearched} />
      {searched ? <Result>{`Searched for: ${searched}`}</Result> : null}
    </Group>
  );
}

function Choices(): React.JSX.Element {
  const [isOn, setOn] = useState(false);
  const [size, setSize] = useState(SIZES[0]);
  const [several, setSeveral] = useState([DRINKS[0]]);
  return (
    <Group title="Choices">
      <ToggleSwitch label="Notifications" value={isOn} onValueChange={setOn} />
      <CheckboxInput label="I agree" checked={isOn} onValueChange={setOn} />
      {SIZES.map((option) => (
        <RadioButtonInput
          key={option}
          label={option}
          selected={option === size}
          onPress={() => setSize(option)}
        />
      ))}
      <ChoicePicker
        label="Size"
        options={SIZES}
        optionTitle={same}
        selection={size}
        onSelectionChange={setSize}
      />
      <SegmentedControl
        multiSelect
        options={DRINKS}
        optionTitle={same}
        selection={several}
        onSelectionChange={setSeveral}
      />
      <Dropdown
        label="Size"
        options={SIZES}
        optionTitle={same}
        selection={size}
        onSelectionChange={setSize}
        searchable
      />
      <Result>{`${size} · ${several.join(' and ') || 'none'} · ${isOn ? 'on' : 'off'}`}</Result>
    </Group>
  );
}

function Amounts(): React.JSX.Element {
  const [volume, setVolume] = useState(0.5);
  const [count, setCount] = useState(1);
  const [price, setPrice] = useState<number | null>(12.5);
  return (
    <Group title="Amounts">
      <SliderInput label="Volume" value={volume} onValueChange={setVolume} />
      <QuantityStepper value={count} onValueChange={setCount} minimumValue={0} maximumValue={5} />
      <CurrencyInput value={price} onValueChange={setPrice} currency="EUR" locale="de-DE" />
      <Result>{`${volume.toFixed(2)} · ${count} · ${price ?? 'no amount'}`}</Result>
    </Group>
  );
}

function CodesTagsAndTimes(): React.JSX.Element {
  const [code, setCode] = useState('');
  const [tags, setTags] = useState(['news']);
  const [isOpen, setOpen] = useState(false);
  return (
    <Group title="Codes, tags and times">
      <OTPInput code={code} onCodeChange={setCode} />
      <TagInput tags={tags} onTagsChange={setTags} placeholder="Add a tag" />
      <DatePickerField label="No date yet" date={null} />
      <TimePickerField
        label="Time"
        time={EARLIER.toDate()}
        isOpen={isOpen}
        onPress={() => setOpen(!isOpen)}
      />
      <Result>
        {`code: ${code || 'none'} · tags: ${tags.join(', ')} · ` +
          (isOpen ? 'your own time picker would open here' : 'tap the time to open a picker')}
      </Result>
    </Group>
  );
}

export function InputsDemo(): React.JSX.Element {
  return (
    <View style={styles.stack}>
      <Choices />
      <TextFields />
      <Amounts />
      <CodesTagsAndTimes />
    </View>
  );
}
