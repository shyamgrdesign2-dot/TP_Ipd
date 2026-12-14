/**
 * lazyInline(loader) (owner: shell): React.lazy with a Suspense boundary whose fallback is
 * nothing. For small inline v2 parts the host renders (header slots, notices), where the kit's
 * lazyV2 skeleton card would flash inside a header row. Legacy mode never loads the chunk.
 */
import React, { Suspense, lazy } from "react";

export default function lazyInline(loader) {
  const Lazy = lazy(loader);
  function LazyInline(props) {
    return (
      <Suspense fallback={null}>
        <Lazy {...props} />
      </Suspense>
    );
  }
  LazyInline.displayName = "LazyInline";
  return LazyInline;
}
