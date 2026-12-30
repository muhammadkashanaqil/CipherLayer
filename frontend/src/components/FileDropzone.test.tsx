import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import FileDropzone from "./FileDropzone";
import { makeFile } from "../test/fixtures";

function setup(props: Partial<React.ComponentProps<typeof FileDropzone>> = {}) {
  const onFile = vi.fn();
  render(<FileDropzone id="f" label="Choose a file" hint="Up to 5 MB" file={null} onFile={onFile} {...props} />);
  return onFile;
}

describe("FileDropzone", () => {
  it("shows the prompt and the hint", () => {
    setup();
    expect(screen.getByText(/drag a file here/i)).toBeInTheDocument();
    expect(screen.getByText("Up to 5 MB")).toBeInTheDocument();
  });

  it("picks a file with the file chooser", async () => {
    const onFile = setup();
    const file = makeFile("a.txt");
    await userEvent.upload(screen.getByLabelText(/drag a file here/i), file);
    expect(onFile).toHaveBeenCalledWith(file);
  });

  it("accepts a dropped file and only the first of several", () => {
    const onFile = setup();
    const zone = screen.getByText(/drag a file here/i).closest("label")!;
    const a = makeFile("a.txt"), b = makeFile("b.txt");
    fireEvent.drop(zone, { dataTransfer: { files: [a, b] } });
    expect(onFile).toHaveBeenCalledTimes(1);
    expect(onFile).toHaveBeenCalledWith(a);
  });

  it("highlights while dragging over and resets afterwards", () => {
    setup();
    const zone = screen.getByText(/drag a file here/i).closest("label")!;
    fireEvent.dragEnter(zone);
    expect(screen.getByText(/drop the file here/i)).toBeInTheDocument();
    fireEvent.dragLeave(zone);
    expect(screen.getByText(/drag a file here/i)).toBeInTheDocument();
  });

  it("ignores drops while disabled", () => {
    const onFile = setup({ disabled: true });
    const zone = screen.getByText(/drag a file here/i).closest("label")!;
    fireEvent.drop(zone, { dataTransfer: { files: [makeFile()] } });
    expect(onFile).not.toHaveBeenCalled();
  });

  it("shows the chosen file with its size and lets the user remove it", async () => {
    const onFile = setup({ file: makeFile("report.pdf", "x".repeat(2048)) });
    expect(screen.getByText("report.pdf")).toBeInTheDocument();
    expect(screen.getByText("2.0 KB")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /remove report\.pdf/i }));
    expect(onFile).toHaveBeenCalledWith(null);
  });
});
