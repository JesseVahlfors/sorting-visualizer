import "./App.css";
import Header, { Footer } from "./components/Header";
import VisualizationArea from "./components/VisualizationArea";

function App() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Header />
      <main id="main-content" tabIndex={-1}>
        <VisualizationArea />
        <section className="how-it-works" aria-labelledby="how-heading">
          <h2 id="how-heading">How it works</h2>
          <div className="how-grid">
            <div>
              <h3>Django REST API</h3>
              <p>React sends the shared array and chosen algorithm to Django. The API returns an ordered list of steps for that card to replay.</p>
            </div>
            <div>
              <h3>Reusable card component</h3>
              <p>Every card uses the same component. Changing an algorithm changes the steps requested for that card.</p>
            </div>
            <div>
              <h3>Shared <code>usePlayback</code> hook</h3>
              <p>Each card uses the same <code>usePlayback</code> hook to step through its operations. All cards share the play, pause and speed controls.</p>
            </div>
          </div>
          <p>All five algorithms use the same step format. The same renderer handles comparisons, swaps, writes, moves, held keys, gaps, pivots, groups and sorted positions.</p>
          <a href="https://github.com/JesseVahlfors/sorting-visualizer">View the sorting-visualizer source on GitHub <span aria-hidden="true">→</span></a>
        </section>
      </main>
      <Footer />
    </>
  );
}

export default App;
