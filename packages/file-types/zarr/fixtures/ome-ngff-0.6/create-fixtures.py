# /// script
# requires-python = ">=3.12"
# dependencies = [
#     'numpy>=2',
#     'zarr>=3',
#     'yaozarrs[write-zarr]==0.5.0',
# ]
# ///

# Creates minimal OME-NGFF v0.6 (OME-Zarr) fixtures.
# The metadata is validated by yaozarrs against the v0.6 specification.

import argparse
from pathlib import Path

import numpy as np
from yaozarrs import v06
from yaozarrs.write.v06 import write_image


def physical_axes(names):
    return [
        {"name": "c", "type": "channel"} if name == "c"
        else {"name": name, "type": "space", "unit": "micrometer"}
        for name in names
    ]


def create_image(output_dir):
    # A CYX image with two resolution levels.
    # - The datasets map to the "physical" (intrinsic) coordinate system.
    #   The second level uses a sequence of a scale and a translation.
    # - The multiscale-level transformation maps "physical" to "global".
    # - A child label image is linked by an identity transformation.
    image = v06.Image.model_validate({
        "multiscales": [{
            "name": "blobs",
            "coordinateSystems": [
                {"name": "physical", "axes": physical_axes("cyx")},
                {"name": "global", "axes": physical_axes("cyx")},
            ],
            "datasets": [
                {
                    "path": "s0",
                    "coordinateTransformations": [{
                        "type": "scale",
                        "scale": [1.0, 0.5, 0.5],
                        "input": {"path": "s0"},
                        "output": {"name": "physical"},
                    }],
                },
                {
                    "path": "s1",
                    "coordinateTransformations": [{
                        "type": "sequence",
                        "transformations": [
                            {"type": "scale", "scale": [1.0, 1.0, 1.0]},
                            {"type": "translation", "translation": [0.0, 0.25, 0.25]},
                        ],
                        "input": {"path": "s1"},
                        "output": {"name": "physical"},
                    }],
                },
            ],
            "coordinateTransformations": [
                {
                    "type": "sequence",
                    "transformations": [
                        {"type": "scale", "scale": [1.0, 2.0, 2.0]},
                        {"type": "translation", "translation": [0.0, 10.0, 20.0]},
                    ],
                    "input": {"name": "physical"},
                    "output": {"name": "global"},
                },
                {
                    "type": "identity",
                    "input": {"name": "physical"},
                    "output": {"name": "physical", "path": "labels/cells"},
                },
            ],
        }],
        "omero": {
            "channels": [
                {"label": "red", "color": "FF0000", "window": {"min": 0, "max": 255, "start": 0, "end": 200}},
                {"label": "green", "color": "00FF00", "window": {"min": 0, "max": 255, "start": 0, "end": 200}},
                {"label": "blue", "color": "0000FF", "window": {"min": 0, "max": 255, "start": 0, "end": 200}},
            ],
            "rdefs": {"model": "color"},
        },
    })

    labels = v06.LabelImage.model_validate({
        "multiscales": [{
            "name": "cells",
            "coordinateSystems": [{"name": "physical", "axes": physical_axes("cyx")}],
            "datasets": [
                {
                    "path": "s0",
                    "coordinateTransformations": [{
                        "type": "scale",
                        "scale": [1.0, 0.5, 0.5],
                        "input": {"path": "s0"},
                        "output": {"name": "physical"},
                    }],
                },
                {
                    "path": "s1",
                    "coordinateTransformations": [{
                        "type": "sequence",
                        "transformations": [
                            {"type": "scale", "scale": [1.0, 1.0, 1.0]},
                            {"type": "translation", "translation": [0.0, 0.25, 0.25]},
                        ],
                        "input": {"path": "s1"},
                        "output": {"name": "physical"},
                    }],
                },
            ],
        }],
        "image-label": {
            "colors": [{"label-value": 1, "rgba": [255, 0, 0, 255]}],
            "source": {"image": "../../"},
        },
    })

    rng = np.random.default_rng(0)
    data = rng.integers(0, 255, size=(3, 16, 16), dtype=np.uint8)
    label_data = np.zeros((1, 16, 16), dtype=np.uint16)
    label_data[0, 2:6, 2:6] = 1
    label_data[0, 9:14, 8:12] = 2

    write_image(
        output_dir / "image.ome.zarr",
        image,
        [data, data[:, ::2, ::2]],
        labels={"cells": (labels, [label_data, label_data[:, ::2, ::2]])},
        writer="zarr",
        chunks=None,
        compression="none",
        overwrite=True,
    )


def main(output_dir):
    output_dir.mkdir(exist_ok=True)
    create_image(output_dir)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Creates minimal OME-NGFF v0.6 fixtures."
    )
    parser.add_argument("dest", help="Directory where zarr files should be written", type=Path)
    args = parser.parse_args()
    main(args.dest)
