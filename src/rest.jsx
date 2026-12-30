import About from './sections/About';
import Skills from './sections/Skills';
import Certificates from './sections/Certificates';
import Projects from './sections/Projects';
import Ridge from './press/Ridge';
import Experience from './sections/Experience';
import Blog from './sections/Blog';
import Seam from './press/Seam';
import Contact from './sections/Contact';

/** Everything after the front page, in reading order (src/data/sections.js has the same one): a file of its own, so the front page doesn't wait for it (src/life/whole.js). */
export default [
  <About key="about" />,
  <Projects key="projects" />,
  <Skills key="skills" />,
  <Certificates key="certificates" />,
  <Ridge key="ridge" />,
  <Experience key="experience" />,
  <Blog key="writing" />,
  <Seam key="seam" variant="ink-red" />,
  <Contact key="contact" />,
];
