import React, { useState } from 'react';
import { makeStyles, MenuItem, Add as AddIcon } from '@vitessce/styles';
import { PopperMenu } from '@vitessce/vit-s';
import type { RasterLayerMeta } from '@vitessce/spatial-utils';

const useStyles = makeStyles()(() => ({
  addButton: {
    marginTop: '10px',
    marginBottom: '10px',
    fontWeight: 400,
  },
}));

function ImageAddIcon() {
  return (
    <>
      <AddIcon />
      Add Image Layer
    </>
  );
}

function ImageAddButton({ imageOptions, handleImageAdd }: {
  imageOptions: RasterLayerMeta[] | null | undefined;
  handleImageAdd: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const { classes } = useStyles();

  const handleAdd = (index: number) => {
    setOpen(prev => !prev);
    handleImageAdd(index);
  };

  if (!imageOptions) return null;
  return (
    <PopperMenu
      open={open}
      setOpen={setOpen}
      buttonIcon={<ImageAddIcon />}
      buttonClassName={classes.addButton}
      placement="bottom-start"
      aria-label="Add image menu"
    >
      {imageOptions.map((imgData, i) => (
        <MenuItem dense key={imgData.name} onClick={() => handleAdd(i)}>
          <span>{imgData.name}</span>
        </MenuItem>
      ))}
    </PopperMenu>
  );
}

export default ImageAddButton;
