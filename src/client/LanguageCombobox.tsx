interface LanguageComboboxProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

const POPULAR_LANGUAGES = [
  "English",
  "Mandarin Chinese",
  "Hindi",
  "Spanish",
  "French",
  "Arabic",
  "Bengali",
  "Portuguese",
  "Russian",
  "Urdu",
  "Polish",
];

export function LanguageCombobox({
  id,
  label,
  value,
  onChange,
  placeholder,
}: LanguageComboboxProps) {
  const optionsId = `${id}-options`;
  return (
    <>
      <label htmlFor={id}>
        {label}
        <input
          id={id}
          type="text"
          list={optionsId}
          autoComplete="off"
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
        />
      </label>
      <datalist id={optionsId}>
        {POPULAR_LANGUAGES.map((language) => (
          <option key={language} value={language} />
        ))}
      </datalist>
    </>
  );
}
