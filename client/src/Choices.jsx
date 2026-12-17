import { ResetIcon } from './icons';

// Radio groups drawn as tiles (shape) or a segmented bar (style, length).
// Real radio inputs sit over each option, so keyboard and screen-reader behaviour is native.

function Choice({ name, value, checked, onChange, children }) {
  return (
    <label className="choice">
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} />
      {children}
    </label>
  );
}

export function ShapePicker({ aspects, value, onChange, disabled }) {
  return (
    <fieldset className="field" disabled={disabled}>
      <legend className="field-label">Shape</legend>
      <div className="tiles">
        {aspects.map((aspect) => (
          <Choice key={aspect.id} name="aspect" value={aspect.id} checked={value === aspect.id} onChange={onChange}>
            <span className="choice-body tile">
              <span className="tile-icon" aria-hidden="true">
                <span
                  style={{
                    width: aspect.width >= aspect.height ? 28 : (28 * aspect.width) / aspect.height,
                    height: aspect.height >= aspect.width ? 28 : (28 * aspect.height) / aspect.width,
                  }}
                />
              </span>
              <span className="tile-label">{aspect.label}</span>
              <span className="tile-use">{aspect.use}</span>
            </span>
          </Choice>
        ))}
      </div>
    </fieldset>
  );
}

export function LengthPicker({ lengths, value, onChange, disabled }) {
  return (
    <fieldset className="field" disabled={disabled}>
      <legend className="field-label">Length</legend>
      <div className="segmented">
        {lengths.map((seconds) => (
          <Choice key={seconds} name="length" value={seconds} checked={value === seconds} onChange={onChange}>
            <span className="choice-body segmented-item">{seconds}s</span>
          </Choice>
        ))}
      </div>
    </fieldset>
  );
}

export function StylePicker({ styles, value, onChange, disabled }) {
  return (
    <fieldset className="field" disabled={disabled}>
      <legend className="field-label">Style</legend>
      <div className="segmented">
        {styles.map((style) => (
          <Choice key={style.id} name="style" value={style.id} checked={value === style.id} onChange={onChange}>
            <span className="choice-body segmented-item">{style.label}</span>
          </Choice>
        ))}
      </div>
    </fieldset>
  );
}

// A labelled slider with its current value shown at the right of the label.
// The track fills between `range.default` and the handle, so it shows how far, and which way,
// the value has moved. A reset button appears once it has moved.
export function RangeSlider({ label, range, value, onChange, disabled, format }) {
  const text = format(value);
  const at = (v) => `${((v - range.min) / (range.max - range.min)) * 100}%`;
  const [from, to] = value < range.default ? [at(value), at(range.default)] : [at(range.default), at(value)];
  return (
    <fieldset className="field" disabled={disabled}>
      <legend className="field-label field-label-row">
        <span>{label}</span>
        <span className="field-meta">
          {value !== range.default && (
            <button
              type="button"
              className="slider-reset"
              onClick={() => onChange(range.default)}
              aria-label={`Reset ${label.toLowerCase()}`}
              title="Reset"
            >
              {ResetIcon}
            </button>
          )}
          <span className="field-value" aria-hidden="true">
            {text}
          </span>
        </span>
      </legend>
      <input
        className="range"
        type="range"
        min={range.min}
        max={range.max}
        step={range.step}
        value={value}
        style={{ '--from': from, '--to': to }}
        aria-label={label}
        aria-valuetext={text}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </fieldset>
  );
}

export const formatZoom = (value) => `${Math.round(value * 100)}%`;

// e.g. "Left 12%", "Centre", "Down 8%"
export const formatOffset = (before, after) => (value) => {
  const percent = Math.round(Math.abs(value) * 100);
  if (percent === 0) return 'Centre';
  return `${value < 0 ? before : after} ${percent}%`;
};
