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
  unitCategories,
  type UnitCategory,
} from "./conversions";

export default function View({ search, host }: AddonViewProps) {
  const [category, setCategory] = useState<UnitCategory>("Length");
  const [from, setFrom] = useState("km");
  const [to, setTo] = useState("mi");
  const value = Number(search.value.trim() || 1);
  const converted = convertValue(value, category, from, to);
  const result = converted === null ? "" : formatUnitValue(converted);
  useSubmit(search, () => (result ? host.copy(result) : undefined));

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
          <option key={name}>{name}</option>
        ))}
      </Select>
      <Row>
        <Select value={from} onChange={(event) => setFrom(event.target.value)}>
          {options}
        </Select>
        <IconButton
          label="Swap units"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
        >
          ⇄
        </IconButton>
        <Select value={to} onChange={(event) => setTo(event.target.value)}>
          {options}
        </Select>
      </Row>
      <ResultItem
        title={result || "Invalid value"}
        subtitle="Press Enter or click to copy"
        onClick={() => void host.copy(result)}
      />
      <Card>{getConversionFormula(category, from, to)}</Card>
    </div>
  );
}
