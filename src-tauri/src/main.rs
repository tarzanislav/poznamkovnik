// SPDX-License-Identifier: MPL-2.0
// Spustiteľný súbor pre Windows; Android berie knižnicu priamo.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    poznamkovnik_lib::run()
}
