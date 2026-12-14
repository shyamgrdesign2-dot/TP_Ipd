import React from "react";
import SearchInput from "../../inPatients/components/SearchInput";
import "./WardSearchBar.scss";

const WardSearchBar = ({ value, onChange, placeholder = "Search by ward name" }) => {
  return (
    <div className="ward-search-bar">
      <SearchInput
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        onClear={() => onChange("")}
      />
    </div>
  );
};

export default React.memo(WardSearchBar);

