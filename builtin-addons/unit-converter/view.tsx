import React, { useState } from "react";
import type { AddonViewProps } from "command-z-addon";
import {
  Card,
  IconButton,
  ResultItem,
  Row,
  Select,
  useSubmit,
} from "command-z-addon/ui";
import {
  convertValue,
  formatUnitValue,
  getConversionFormula,
  getUnit,
  unitCategories,
  type UnitCategory,
} from "./conversions";
import "./style.css";

export default function View({ search, host }: AddonViewProps) {
  const [category, setCategory] = useState<UnitCategory>("Length");
  const [from, setFrom] = useState("km");
  const [to, setTo] = useState("mi");

  const rawValue = search.value.trim();
  const value = Number(rawValue);

  const converted =
    rawValue && Number.isFinite(value)
      ? convertValue(value, category, from, to)
      : null;

  const result = converted === null ? "" : formatUnitValue(converted);

  const fromUnit = getUnit(category, from);
  const toUnit = getUnit(category, to);

  const copyResult = () => {
    if (result) {
      return host.copy(result);
    }
  };

  useSubmit(search, copyResult);

  const options = unitCategories[category].map((unit) => (
    <option key={unit.id} value={unit.id}>
      {unit.name} ({unit.symbol})
    </option>
  ));

  return (
    <div className="cz-view">
      <Select
        value={category}
        onChange={(event) => {
          const next = event.target.value as UnitCategory;

          setCategory(next);
          setFrom(unitCategories[next][0].id);
          setTo(unitCategories[next][1].id);
        }}
      >
        {Object.keys(unitCategories).map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </Select>

      <Card>
        <div className="unit-converter-fields">
          <div className="unit-converter-field">
            <span>From</span>

            <Select
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            >
              {options}
            </Select>
          </div>

          <IconButton
            label="Swap units"
            className="unit-converter-swap"
            onClick={() => {
              setFrom(to);
              setTo(from);

              if (result) {
                search.setValue(String(converted));
              }
            }}
          >
            ⇄
          </IconButton>

          <div className="unit-converter-field">
            <span>To</span>

            <Select value={to} onChange={(event) => setTo(event.target.value)}>
              {options}
            </Select>
          </div>
        </div>
      </Card>

      {result ? (
        <ResultItem
          title={`${result} ${toUnit?.symbol ?? ""}`}
          subtitle={`${rawValue} ${fromUnit?.symbol ?? ""} · Press Enter to copy`}
          onClick={() => void copyResult()}
        />
      ) : (
        <ResultItem
          title={rawValue ? "Invalid number" : "Enter a value"}
          subtitle="Type a number in the command palette"
        />
      )}

      <Card className="unit-converter-formula">
        <Row>
          <span>Conversion formula</span>
        </Row>

        <strong>{getConversionFormula(category, from, to)}</strong>
      </Card>
    </div>
  );
}
