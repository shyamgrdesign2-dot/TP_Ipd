import React, { useState } from "react";
import styles from "../../presentation/IpdFilters.module.scss";
import { InputBox, TPIcon } from "@dhspl-tatvacare/tesseract-ui";

const SearchInput = ({ value, onChange, onClear, placeholder, className }) => {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <InputBox
      size="sm"
      fullWidth
      value={value}
      placeholder={placeholder}
      className={`ipd-search-input ${styles.searchField} ${className || ""} ${
        isFocused ? "search-input-active" : ""
      }`}
      leftIcon={<TPIcon name="search-normal" size={16} />}
      rightIcon={
        value.length > 0 && <i className="icon-Cross" onClick={onClear}></i>
      }
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
    />
  );
};

export default SearchInput;
