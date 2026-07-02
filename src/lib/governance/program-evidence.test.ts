import { describe, it, expect } from "vitest";
import {
  dataStoreEvidenceDrafts,
  personnelEvidenceDrafts,
} from "./program-evidence";

describe("dataStoreEvidenceDrafts", () => {
  it("emits nothing when there are no stores", () => {
    expect(
      dataStoreEvidenceDrafts({
        total: 0,
        crossBorder: 0,
        unencrypted: 0,
        highRisk: 0,
      }),
    ).toEqual([]);
  });

  it("emits the inventory fact once stores exist", () => {
    const d = dataStoreEvidenceDrafts({
      total: 3,
      crossBorder: 1,
      unencrypted: 1,
      highRisk: 1,
    });
    expect(d.map((x) => x.label)).toEqual(["Data store inventory maintained"]);
  });

  it("adds the encryption fact only when nothing is unencrypted", () => {
    const d = dataStoreEvidenceDrafts({
      total: 2,
      crossBorder: 0,
      unencrypted: 0,
      highRisk: 0,
    });
    expect(d.map((x) => x.label)).toContain(
      "Encryption at rest verified across data stores",
    );
  });
});

describe("personnelEvidenceDrafts", () => {
  it("emits nothing for an empty org with no training", () => {
    expect(
      personnelEvidenceDrafts(
        { total: 0, active: 0, coverage: 0, staleAccess: 0 },
        false,
      ),
    ).toEqual([]);
  });

  it("emits the access register fact once personnel exist", () => {
    const d = personnelEvidenceDrafts(
      { total: 2, active: 2, coverage: 50, staleAccess: 0 },
      false,
    );
    expect(d.map((x) => x.label)).toEqual([
      "Personnel access register maintained",
    ]);
  });

  it("adds the training facts when published and fully covered", () => {
    const d = personnelEvidenceDrafts(
      { total: 2, active: 2, coverage: 100, staleAccess: 0 },
      true,
    );
    const labels = d.map((x) => x.label);
    expect(labels).toContain("Privacy training programme published");
    expect(labels).toContain("All active personnel completed privacy training");
  });

  it("omits the 100% fact when coverage is below 100", () => {
    const d = personnelEvidenceDrafts(
      { total: 2, active: 2, coverage: 80, staleAccess: 0 },
      true,
    );
    expect(d.map((x) => x.label)).not.toContain(
      "All active personnel completed privacy training",
    );
  });
});
