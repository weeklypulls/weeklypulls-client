import { PictureOutlined } from "@ant-design/icons";
import { Popover, Spin } from "antd";
import React, { useState } from "react";

interface IProps {
  images: string[];
}

// Comic covers are close to 2:3. Reserving that box up front keeps the
// popover from opening small and jumping when the image arrives; the odd
// cover with a different shape is letterboxed against the black popover.
const COVER_WIDTH = 300;
const COVER_HEIGHT = 450;

export function CoverPreview({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="cover-preview" style={{ width: COVER_WIDTH, height: COVER_HEIGHT }}>
      {!loaded && <Spin className="cover-preview-spinner" />}
      <img
        alt="Cover"
        src={src}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        style={{ opacity: loaded ? 1 : 0 }}
      />
    </div>
  );
}

export default function Images({ images }: IProps): React.ReactElement {
  return (
    <>
      {images.map((image) => (
        <Popover color="#000" content={<CoverPreview src={image} />} key={image} placement="bottom">
          <a
            title={image}
            className="action-button"
            href={image}
            rel="noopener noreferrer"
            style={{ marginLeft: "2px" }}
            target="_blank"
          >
            <PictureOutlined />
          </a>
        </Popover>
      ))}
    </>
  );
}
