import Listing from "../components/Listing";
import {
  A,
  C,
  CaptionLabel,
  Figure,
  Section,
  SectionHead,
} from "../components/Prose";
import LazyFigure from "../figures/LazyFigure";
import { LINKS } from "../lib/content";

// The paper's listing (snippets/data.py), with the import wrapped.
const DATA_PY = `from torch_brain.data import (
    ArrayDict, Data, Interval, IrregularTimeSeries, RegularTimeSeries,
)

data = Data(
    spikes=IrregularTimeSeries(timestamps=spike_times, unit_index=spike_units),
    lfp=RegularTimeSeries(voltage=lfp_voltage, sampling_rate=1000.0),
    cursor=RegularTimeSeries(vel=cursor_vel, sampling_rate=100.0),
    trials=Interval(start=trial_starts, end=trial_ends),
    units=ArrayDict(id=unit_ids, region=unit_regions),
    domain="auto",
)
data.save("recording.h5")

data = Data.load("recording.h5")  # no signals are read yet
window = data.slice(10.0, 11.0)   # lazily crop all fields between 10s and 11s
window.cursor.vel                 # read only this field, only in this window
window.spikes.timestamps          # raw spike times, user can choose to bin`;

function Lazy() {
  return (
    <Section id="data">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,640px)] lg:gap-14">
        <SectionHead
          label="Stored by time, read lazily"
          title="Only what you touch is read from disk."
        >
          <p>
            Each field of a <C>Data</C> object carries its own timing, so one{" "}
            <C>slice(start, end)</C> crops spikes, signals at any sampling rate
            and trials consistently. Timestamps in the slice are relative to its
            start.
          </p>
          <p>
            Each recording is stored whole, as one HDF5 file. Opening it reads
            no signals: the object holds references to the data. Slicing only
            records the window. A field is read when you access it, and only for
            that window.
          </p>
          <p className="text-[15px]">
            <A href={LINKS.dataGuide}>Read the data format guide</A>
          </p>
        </SectionHead>
        <Listing
          code={DATA_PY}
          file="data.py"
          caption={
            <>
              <CaptionLabel>Listing 1.</CaptionLabel> Creating a recording,
              saving it, and slicing it. Data is read from disk only when a
              field is accessed.
            </>
          }
        />
      </div>

      <Figure
        n={2}
        className="mt-14 sm:mt-16"
        caption={
          <>
            Lazy loading. The last four lines of Listing 1 run in turn.{" "}
            <C>Data.load</C> and <C>slice</C> read nothing; each field access
            reads that field, inside the window only. Synthetic 20-second
            recording.
          </>
        }
      >
        <LazyFigure />
      </Figure>
    </Section>
  );
}

export default Lazy;
