import { useEffect } from "react";

import { createCanvas, removeCanvas } from "./canvas";

function App() {
  useEffect(() => {
    createCanvas();

    return () => {
      removeCanvas();
    };
  }, []);

  return <></>;
}

export default App;
