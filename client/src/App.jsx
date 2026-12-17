import { useEffect, useRef, useState } from 'react';
import './App.css';
import Player from './Player';
import Footer from './Footer';
import About from './About';
import { RecordIcon, UploadIcon } from './icons';

export default function App() {
  const [image, setImage] = useState(null); // object URL of the chosen file
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  // The image stays in the browser as an object URL; free it when it is replaced or removed.
  useEffect(() => () => image && URL.revokeObjectURL(image), [image]);

  function selectFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file, such as a PNG or JPEG.');
      return;
    }
    setError('');
    setImage(URL.createObjectURL(file));
  }

  const openPicker = () => inputRef.current?.click();

  const errorMessage = error && (
    <p className="message error" role="alert">
      {error}
    </p>
  );

  const dragProps = {
    onDragOver: (event) => {
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
    },
    onDrop: (event) => {
      event.preventDefault();
      setDragging(false);
      selectFile(event.dataTransfer.files[0]);
    },
  };

  return (
    <div className={`app${dragging ? ' dragging' : ''}`} {...dragProps}>
      {image && <div className="backdrop" style={{ backgroundImage: `url(${image})` }} aria-hidden="true" />}

      <header className="header">
        <a className="brand" href="/">
          {RecordIcon}
          <span className="brand-name">VinSpin</span>
        </a>
      </header>

      <main className={`stage${image ? '' : ' landing'}`}>
        {image ? (
          <>
            <Player key={image} src={image} onReplace={openPicker} onRemove={() => setImage(null)} />
            {errorMessage}
          </>
        ) : (
          <>
            <section className="hero">
              <h1>Turn your cover art into a spinning vinyl video</h1>
              <p className="lede">
                Make looping vinyl animations for Reels, TikTok, Spotify Canvas and YouTube. Free, no sign-up, and
                your artwork never leaves your device.
              </p>
              <button className="dropzone" onClick={openPicker}>
                <span className="dropzone-icon">{UploadIcon}</span>
                <span className="dropzone-title">Upload your cover art</span>
                <span className="dropzone-hint">or drag and drop a PNG, JPEG or WebP</span>
              </button>
              {errorMessage}
            </section>
            <About />
          </>
        )}
      </main>

      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        accept="image/*"
        aria-label="Cover art file"
        tabIndex={-1}
        onChange={(event) => {
          selectFile(event.target.files[0]);
          event.target.value = ''; // allow choosing the same file again
        }}
      />

      <Footer />
    </div>
  );
}
