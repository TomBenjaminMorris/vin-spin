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

export function ZoomSlider({ range, value, onChange, disabled }) {
  const percent = `${Math.round(value * 100)}%`;
  // How far along the track the handle is, so the track can fill up to it.
  const fill = `${((value - range.min) / (range.max - range.min)) * 100}%`;
  return (
    <fieldset className="field" disabled={disabled}>
      <legend className="field-label field-label-row">
        <span>Zoom</span>
        <span className="field-value" aria-hidden="true">
          {percent}
        </span>
      </legend>
      <input
        className="zoom-range"
        type="range"
        min={range.min}
        max={range.max}
        step={range.step}
        value={value}
        style={{ '--fill': fill }}
        aria-label="Zoom"
        aria-valuetext={percent}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </fieldset>
  );
}
