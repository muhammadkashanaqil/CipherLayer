import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import SimpleBarChart from "./SimpleBarChart";

const data = [{ x: "A", y: 1.5, z: 2 }, { x: "B", y: 3.25, z: 1 }, { x: "C", y: 2, z: 2 }];

describe("SimpleBarChart", () => {
  it("draws one bar per data point per series", () => {
    const { container } = render(
      <SimpleBarChart data={data} xKey="x" xLabel="Letter" bars={[{ key: "y", name: "Y", color: "#111111" }, { key: "z", name: "Z", color: "#222222" }]} ariaLabel="test chart" />,
    );
    expect(container.querySelectorAll(".recharts-bar-rectangle")).toHaveLength(6);
    expect(container.querySelector(".recharts-legend-wrapper")).toBeInTheDocument();       // two series -> legend
  });

  it("colours only the highlighted bar differently", () => {
    const { container } = render(
      <SimpleBarChart data={data} xKey="x" xLabel="Letter" bars={[{ key: "y", name: "Y", color: "#111111" }]} highlightIndex={1} ariaLabel="test chart" />,
    );
    const fills = [...container.querySelectorAll(".recharts-bar-rectangle path")].map((p) => p.getAttribute("fill"));
    expect(fills).toEqual(["#111111", "#059669", "#111111"]);
    expect(container.querySelector(".recharts-legend-wrapper")).not.toBeInTheDocument();    // single series -> no legend
  });

  it("can draw a reference line", () => {
    const { container } = render(
      <SimpleBarChart data={data} xKey="x" xLabel="Letter" bars={[{ key: "y", name: "Y", color: "#111" }]} referenceY={2} referenceLabel="English" ariaLabel="test chart" />,
    );
    expect(container.querySelector(".recharts-reference-line")).toBeInTheDocument();
  });

  it("hides the drawing from screen readers but offers the numbers as a table", () => {
    render(<SimpleBarChart data={data} xKey="x" xLabel="Letter" bars={[{ key: "y", name: "Y value", color: "#111" }]} highlightIndex={1} ariaLabel="Frequencies by letter" decimals={1} />);
    expect(screen.getByTestId("chart")).toHaveAttribute("aria-hidden", "true");
    const table = screen.getByRole("table", { name: "Frequencies by letter", hidden: true });
    const rows = within(table).getAllByRole("row", { hidden: true });
    expect(rows).toHaveLength(4);                                  // header + 3 data rows
    expect(within(table).getByRole("columnheader", { name: "Y value", hidden: true })).toBeInTheDocument();
    expect(within(rows[2]).getByText("3.3", { exact: false, ignore: "" })).toBeInTheDocument();   // 3.25 -> one decimal
    expect(rows[2]).toHaveClass("font-semibold");                  // the highlighted row is emphasised in the table too
  });
});
