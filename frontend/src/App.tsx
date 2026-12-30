import { Route, Routes } from "react-router-dom";
import Activity from "./pages/Activity";
import Cryptanalysis from "./pages/Cryptanalysis";
import Layout from "./components/Layout";
import Encrypt from "./pages/Encrypt";
import Home from "./pages/Home";
import Lab from "./pages/Lab";
import Learn from "./pages/Learn";
import NotFound from "./pages/NotFound";
import Visualizer from "./pages/Visualizer";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="encrypt" element={<Encrypt />} />
        <Route path="visualizer" element={<Visualizer />} />
        <Route path="lab" element={<Lab />} />
        <Route path="cryptanalysis" element={<Cryptanalysis />} />
        <Route path="learn" element={<Learn />} />
        <Route path="activity" element={<Activity />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
